# MPL-2.0
import unittest,os
from unittest.mock import patch
import beta_track as t

class BetaChannel(unittest.TestCase):
    def test_numeric(self):
        self.assertEqual(t.identity('163.0b7'),('163.0',7))
        for value in ('163.0','163.0a1','163.0b0','163.0b01','163.0b7/..','163.0rc1'):
            with self.assertRaises(ValueError):t.identity(value)
    def test_order(self):
        for v,app,display,expected in [
            ('163.0b7','162.0.2','162.0.2',True),('163.0b7','163.0','163.0',False),
            ('163.0b7','163.0','163.0b7',False),('163.0b10','163.0','163.0b9',True),
            ('163.0b8','163.0','163.0b10',False),('164.0b1','163.0','163.0b10',True)]:
            self.assertEqual(t.newer(v,app,display),expected)
        with self.assertRaises(ValueError):t.newer('163.0b8','162.0','163.0b7')
    def test_single_dispatch(self):
        for platform in t.CHANNELS:
            calls=[]
            def api(path,body=None):
                if body:calls.append((path,body))
                return {'total_count':0}
            data=dict(source='a'*40,firefox='163.0b7',previous='20261227225318')
            with patch.object(t,'candidate',return_value=data),patch.object(t,'api',api),patch.object(t,'put') as put,patch.object(t,'read',side_effect=[None,None,data]):
                self.assertEqual(t.watch(platform,'163.0b7',True),'dispatched')
                self.assertEqual(t.watch(platform,'163.0b7',True),'already reserved')
                put.assert_called_once()
                self.assertEqual(len(calls),1)
                self.assertEqual(calls[0][1]['ref'],t.CHANNELS[platform][0])
    def test_existing_job(self):
        with patch.object(t,'candidate',return_value={'source':'b'*40}),patch.object(t,'api',return_value={'total_count':1}),patch.object(t,'read',return_value=None),patch.object(t,'put') as put:
            self.assertEqual(t.watch('windows','163.0b7',True),'busy')
            put.assert_not_called()
    def test_wrong_branch(self):
        with patch.object(t,'target',return_value='163.0b7'),patch.dict(os.environ,GITHUB_REF='refs/heads/main',GITHUB_SHA='a'*40):
            with self.assertRaises(ValueError):t.admit('windows')

import beta_track as t

class NewYear(unittest.TestCase):
    def test_once(self):
        for p in t.CHANNELS:
            v="163.0b7"
            head=t.BRANCH_BASE[p]
            reserved={}
            launches=[]
            status="in_progress"
            busy=0
            def api(path,body=None,method=None):
                nonlocal head
                if path.startswith("actions/runs/"):
                    return dict(head_branch=t.CHANNELS[p][0],head_sha=t.STUDIO_BASE[p],status=status,conclusion="success")
                if "runs?" in path:return dict(total_count=busy)
                if method=="PATCH":
                    self.assertFalse(body["force"])
                    head=body["sha"]
                elif path.endswith("dispatches"):launches.append(body)
                else:return dict(object=dict(sha=t.STUDIO_HEAD[p] if "prepared/" in path else head))
            with patch.object(t,'target',return_value=v),patch.multiple(t,api=api,read=lambda p,v,k:reserved.get(k),
                                put=lambda p,v,k,d:reserved.update({k:d}),
                                candidate=lambda *a,**kw:dict(source=head,previous="old",firefox=v)):
                self.assertEqual(t.handover(p,v),"waiting for verified predecessor")
                status="completed"
                busy=1
                self.assertEqual(t.handover(p,v),"busy")
                busy=0
                self.assertEqual(t.handover(p,v),"dispatched")
                self.assertEqual(t.handover(p,v),"inactive")
                self.assertEqual(len(launches),1)
                self.assertEqual(launches[0]["inputs"]["source"],t.STUDIO_HEAD[p])
if __name__=='__main__':unittest.main()
